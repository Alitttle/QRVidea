import { describe, expect, it } from 'vitest'
import { resolvePdfPinchZoom, resolvePdfSwipeStep } from './pdfPreviewSwipe'

describe('resolvePdfSwipeStep', () => {
  it('returns next page for a quick left swipe', () => {
    const step = resolvePdfSwipeStep({
      deltaX: -80,
      deltaY: 12,
      durationMs: 220,
      zoom: 1,
      currentPageIndex: 1,
      pageCount: 5
    })
    expect(step).toBe(1)
  })

  it('returns previous page for a quick right swipe', () => {
    const step = resolvePdfSwipeStep({
      deltaX: 90,
      deltaY: -8,
      durationMs: 180,
      zoom: 1,
      currentPageIndex: 2,
      pageCount: 5
    })
    expect(step).toBe(-1)
  })

  it('ignores mostly vertical movements', () => {
    const step = resolvePdfSwipeStep({
      deltaX: -80,
      deltaY: 120,
      durationMs: 200,
      zoom: 1,
      currentPageIndex: 2,
      pageCount: 5
    })
    expect(step).toBe(0)
  })

  it('ignores swipes when zoomed in', () => {
    const step = resolvePdfSwipeStep({
      deltaX: -100,
      deltaY: 10,
      durationMs: 230,
      zoom: 1.2,
      currentPageIndex: 2,
      pageCount: 5
    })
    expect(step).toBe(0)
  })

  it('does not cross page boundaries', () => {
    expect(
      resolvePdfSwipeStep({
        deltaX: 120,
        deltaY: 0,
        durationMs: 160,
        zoom: 1,
        currentPageIndex: 0,
        pageCount: 5
      })
    ).toBe(0)

    expect(
      resolvePdfSwipeStep({
        deltaX: -120,
        deltaY: 0,
        durationMs: 160,
        zoom: 1,
        currentPageIndex: 4,
        pageCount: 5
      })
    ).toBe(0)
  })
})

describe('resolvePdfPinchZoom', () => {
  it('zooms in when distance increases', () => {
    const zoom = resolvePdfPinchZoom({
      startZoom: 1,
      startDistance: 100,
      currentDistance: 160,
      minZoom: 1,
      maxZoom: 3
    })
    expect(zoom).toBe(1.6)
  })

  it('zooms out when distance decreases', () => {
    const zoom = resolvePdfPinchZoom({
      startZoom: 2,
      startDistance: 200,
      currentDistance: 120,
      minZoom: 1,
      maxZoom: 3
    })
    expect(zoom).toBe(1.2)
  })

  it('clamps to zoom range', () => {
    expect(
      resolvePdfPinchZoom({
        startZoom: 2.5,
        startDistance: 100,
        currentDistance: 300,
        minZoom: 1,
        maxZoom: 3
      })
    ).toBe(3)
    expect(
      resolvePdfPinchZoom({
        startZoom: 1.2,
        startDistance: 200,
        currentDistance: 40,
        minZoom: 1,
        maxZoom: 3
      })
    ).toBe(1)
  })
})
