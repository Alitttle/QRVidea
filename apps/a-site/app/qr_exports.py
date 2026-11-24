"""Sharp, opaque QR exports. Styling never changes the encoded public URL."""
import io
import math
import re
import struct
import zlib

from media_library import LibraryError


def options(values):
    foreground = values.get('color', '#064e3b')
    background = values.get('background', '#ffffff')
    if not all(isinstance(value, str) and re.fullmatch(r'#[0-9a-fA-F]{6}', value) for value in (foreground, background)):
        raise LibraryError(400, 'errorQrOptions')
    def luminance(color):
        channels = [int(color[i:i+2], 16) / 255 for i in (1, 3, 5)]
        return sum(weight * (channel / 12.92 if channel <= .04045 else ((channel + .055) / 1.055) ** 2.4)
                   for weight, channel in zip((.2126, .7152, .0722), channels))
    light, dark = luminance(background), luminance(foreground)
    if dark >= light or (light + .05) / (dark + .05) < 7:
        raise LibraryError(400, 'errorQrContrast')
    try:
        size = int(values.get('size', 1024))
        mm = int(values.get('mm', 50))
        copies = int(values.get('copies', 1))
    except (TypeError, ValueError):
        raise LibraryError(400, 'errorQrOptions')
    paper = values.get('paper', 'Carta')
    if size not in (1024, 2048) or not 20 <= mm <= 120 or copies not in (1, 4, 9) or paper not in ('A4', 'Carta'):
        raise LibraryError(400, 'errorQrOptions')
    return dict(color=foreground.lower(), background=background.lower(), size=size, mm=mm, copies=copies, paper=paper)


def svg(matrix, settings):
    size = len(matrix)
    cells = ''.join(f'M{x} {y}h1v1h-1z' for y, row in enumerate(matrix) for x, on in enumerate(row) if on)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{settings["size"]}" height="{settings["size"]}" '
            f'viewBox="0 0 {size} {size}" shape-rendering="crispEdges"><rect width="{size}" height="{size}" '
            f'fill="{settings["background"]}"/><path fill="{settings["color"]}" d="{cells}"/></svg>').encode()


def png(matrix, settings):
    size, modules = settings['size'], len(matrix)
    colors = [bytes.fromhex(settings[key][1:]) for key in ('background', 'color')]
    columns = [x * modules // size for x in range(size)]
    rows = [b'\x00' + b''.join(colors[bool(row[x])] for x in columns) for row in matrix]
    raw = b''.join(rows[y * modules // size] for y in range(size))
    def chunk(kind, value):
        return struct.pack('>I', len(value)) + kind + value + struct.pack('>I', zlib.crc32(kind + value))
    return (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', size, size, 8, 2, 0, 0, 0))
            + chunk(b'IDAT', zlib.compress(raw, 6)) + chunk(b'IEND', b''))


def pdf(entries, settings):
    grid = math.isqrt(settings['copies'])
    if settings['mm'] > min((210 if settings['paper'] == 'A4' else 215.9) - 28,
                            (297 if settings['paper'] == 'A4' else 279.4) - 40) / grid - 8:
        raise LibraryError(400, 'errorQrPaperFit')
    # Import only for PDF: other app features remain available without this optional runtime package.
    try:
        from reportlab.pdfgen import canvas
        from reportlab.lib.colors import HexColor
        from reportlab.lib.pagesizes import A4, letter
        from reportlab.lib.units import mm
    except ImportError:
        raise LibraryError(503, 'errorQrPdfRuntime')
    out = io.BytesIO()
    paper = A4 if settings['paper'] == 'A4' else letter
    document = canvas.Canvas(out, pagesize=paper, pageCompression=1)
    document.setTitle('QRVidea QR print sheet')
    slot_width, slot_height = (paper[0] - 28 * mm) / grid, (paper[1] - 40 * mm) / grid
    for slug, matrix in entries:
        document.setFont('Helvetica', 10)
        document.setFillColor(HexColor('#1f2933'))
        document.drawString(14 * mm, paper[1] - 15 * mm, 'QRVidea / ' + slug)
        side = settings['mm'] * mm
        for index in range(settings['copies']):
            left = 14 * mm + (index % grid) * slot_width + (slot_width - side) / 2
            bottom = paper[1] - 26 * mm - (index // grid + 1) * slot_height + (slot_height - side) / 2
            document.setFillColor(HexColor(settings['background']))
            document.rect(left, bottom, side, side, fill=1, stroke=0)
            document.setFillColor(HexColor(settings['color']))
            unit = side / len(matrix)
            path = document.beginPath()
            for y, row in enumerate(matrix):
                for x, on in enumerate(row):
                    if on:
                        path.rect(left + x * unit, bottom + side - (y + 1) * unit, unit, unit)
            document.drawPath(path, fill=1, stroke=0)
        document.showPage()
    document.save()
    return out.getvalue()
