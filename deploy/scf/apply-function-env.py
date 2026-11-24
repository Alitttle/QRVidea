#!/usr/bin/env python3
"""Apply QRVidea function environment values through the Tencent SCF API.

The script reads values from a protected env file, merges them with the
function's existing variables, optionally deploys the reviewed ZIP, and never
prints secret values.
"""
import argparse
import base64
import datetime
import hashlib
import hmac
import json
import os
from pathlib import Path
import ssl
import sys
import time
import urllib.error
import urllib.request


ENDPOINT = 'https://scf.tencentcloudapi.com/'
HOST = 'scf.tencentcloudapi.com'
SERVICE = 'scf'
VERSION = '2018-04-16'
REGION = 'na-siliconvalley'
FUNCTION_NAME = 'videa-hls-transcode-v2'
NAMESPACE = 'default'
HANDLER = 'index.main_handler'
MAX_CODE_BYTES = 20 * 1024 * 1024
REQUIRED_KEYS = {
    'QRVIDEA_S3_ENDPOINT',
    'QRVIDEA_S3_REGION',
    'QRVIDEA_S3_INPUT_BUCKET',
    'QRVIDEA_S3_OUTPUT_BUCKET',
    'QRVIDEA_S3_ACCESS_KEY',
    'QRVIDEA_S3_SECRET_KEY',
    'QRVIDEA_CALLBACK_BASE_URL',
    'QRVIDEA_CALLBACK_SECRET',
    'QRVIDEA_TEMP_DIR',
    'QRVIDEA_MAX_INPUT_BYTES',
    'QRVIDEA_MAX_DURATION_SECONDS',
    'QRVIDEA_MAX_EXECUTION_SECONDS',
    'QRVIDEA_FFMPEG_THREADS',
}


class CloudError(RuntimeError):
    pass


def load_env(path):
    values = {}
    with open(str(path), 'r', encoding='utf-8') as stream:
        for number, raw in enumerate(stream, 1):
            line = raw.rstrip('\r\n')
            if not line or line.startswith('#'):
                continue
            if '=' not in line:
                raise RuntimeError('Invalid env line {}'.format(number))
            key, value = line.split('=', 1)
            if key not in REQUIRED_KEYS:
                raise RuntimeError('Unexpected function variable {}'.format(key))
            if not value or value.startswith('CHANGE_ME'):
                raise RuntimeError('Unset function variable {}'.format(key))
            if any(character in value for character in '\r\n\x00'):
                raise RuntimeError('Invalid value for {}'.format(key))
            if len(value.encode('utf-8')) > 64:
                raise RuntimeError('Function variable {} exceeds 64 bytes'.format(key))
            if key in values:
                raise RuntimeError('Duplicate function variable {}'.format(key))
            values[key] = value
    missing = sorted(REQUIRED_KEYS - set(values))
    if missing:
        raise RuntimeError('Missing function variables: {}'.format(', '.join(missing)))
    return values


def _hmac(key, message):
    return hmac.new(key, message.encode('utf-8'), hashlib.sha256).digest()


def authorization(body, secret_id, secret_key, timestamp, token=None):
    date = datetime.datetime.utcfromtimestamp(timestamp).strftime('%Y-%m-%d')
    scope = '{}/scf/tc3_request'.format(date)
    content_type = 'application/json; charset=utf-8'
    signed_headers = 'content-type;host'
    canonical = '\n'.join([
        'POST',
        '/',
        '',
        'content-type:{}'.format(content_type),
        'host:{}'.format(HOST),
        '',
        signed_headers,
        hashlib.sha256(body).hexdigest(),
    ])
    string_to_sign = '\n'.join([
        'TC3-HMAC-SHA256',
        str(timestamp),
        scope,
        hashlib.sha256(canonical.encode('utf-8')).hexdigest(),
    ])
    signing_key = _hmac(
        _hmac(_hmac(('TC3' + secret_key).encode('utf-8'), date), SERVICE),
        'tc3_request',
    )
    signature = hmac.new(
        signing_key, string_to_sign.encode('utf-8'), hashlib.sha256
    ).hexdigest()
    headers = {
        'Content-Type': content_type,
        'Host': HOST,
        'Authorization':
            'TC3-HMAC-SHA256 Credential={}/{}, SignedHeaders={}, Signature={}'.format(
                secret_id, scope, signed_headers, signature
            ),
        'X-TC-Action': 'GetFunction',
        'X-TC-Version': VERSION,
        'X-TC-Region': REGION,
        'X-TC-Timestamp': str(timestamp),
    }
    if token:
        headers['X-TC-Token'] = token
    return headers


def call(action, payload, secret_id, secret_key, token=None):
    body = json.dumps(payload, separators=(',', ':'), ensure_ascii=False).encode('utf-8')
    timestamp = int(time.time())
    headers = authorization(body, secret_id, secret_key, timestamp, token)
    headers['X-TC-Action'] = action
    request = urllib.request.Request(ENDPOINT, data=body, headers=headers, method='POST')
    context = ssl.create_default_context()
    try:
        with urllib.request.urlopen(request, timeout=30, context=context) as response:
            result = json.loads(response.read().decode('utf-8'))
    except urllib.error.HTTPError as error:
        try:
            result = json.loads(error.read().decode('utf-8'))
        except Exception:
            raise CloudError('HTTP {}'.format(error.code))
    except Exception as error:
        raise CloudError(type(error).__name__)
    response = result.get('Response') or {}
    if response.get('Error'):
        cloud_error = response['Error']
        raise CloudError('{}: {}'.format(
            cloud_error.get('Code', 'UnknownError'),
            cloud_error.get('Message', 'SCF API rejected the request'),
        ))
    if not response.get('RequestId'):
        raise CloudError('SCF response has no RequestId')
    return response


def get_function(credentials):
    return call(
        'GetFunction',
        {'FunctionName': FUNCTION_NAME, 'Namespace': NAMESPACE},
        credentials['secret_id'],
        credentials['secret_key'],
        credentials.get('token'),
    )


def current_variables(function):
    rows = ((function.get('Environment') or {}).get('Variables') or [])
    if not isinstance(rows, list):
        raise RuntimeError('Invalid existing Environment')
    result = {}
    for row in rows:
        if not isinstance(row, dict) or not row.get('Key'):
            raise RuntimeError('Invalid existing Environment entry')
        result[row['Key']] = row.get('Value', '')
    return result


def apply(function, values, credentials):
    merged = dict(current_variables(function))
    merged.update(values)
    variables = [
        {'Key': key, 'Value': merged[key]}
        for key in sorted(merged)
    ]
    response = call(
        'UpdateFunctionConfiguration',
        {
            'FunctionName': FUNCTION_NAME,
            'Namespace': NAMESPACE,
            'Environment': {'Variables': variables},
        },
        credentials['secret_id'],
        credentials['secret_key'],
        credentials.get('token'),
    )
    verified = get_function(credentials)
    applied = current_variables(verified)
    changed = [key for key in sorted(values) if applied.get(key) != values[key]]
    if changed:
        raise RuntimeError(
            'Configuration verification failed for {}'.format(', '.join(changed))
        )
    return response.get('RequestId')


def validate_code(path):
    code = Path(path)
    if code.is_symlink() or not code.is_file():
        raise RuntimeError('Function code must be a regular ZIP file')
    if code.suffix.lower() != '.zip':
        raise RuntimeError('Function code must use a .zip extension')
    data = code.read_bytes()
    if not data or len(data) > MAX_CODE_BYTES:
        raise RuntimeError('Function code ZIP size is invalid')
    return data


def apply_code(code_file, credentials):
    data = validate_code(code_file)
    response = call(
        'UpdateFunctionCode',
        {
            'FunctionName': FUNCTION_NAME,
            'Namespace': NAMESPACE,
            'Handler': HANDLER,
            'ZipFile': base64.b64encode(data).decode('ascii'),
            'Publish': 'FALSE',
        },
        credentials['secret_id'],
        credentials['secret_key'],
        credentials.get('token'),
    )
    verified = get_function(credentials)
    if verified.get('Handler') != HANDLER:
        raise RuntimeError('Function code verification failed')
    return response.get('RequestId')


def credentials_from_environment():
    secret_id = os.environ.get('TENCENTCLOUD_SECRET_ID', '').strip()
    secret_key = os.environ.get('TENCENTCLOUD_SECRET_KEY', '').strip()
    token = os.environ.get('TENCENTCLOUD_SESSION_TOKEN', '').strip() or None
    return {
        'secret_id': secret_id,
        'secret_key': secret_key,
        'token': token,
    }


def main():
    parser = argparse.ArgumentParser(
        description='Apply QRVidea function environment values through SCF API'
    )
    parser.add_argument('env_file')
    parser.add_argument('--code', help='reviewed qrvidea-scf-transcoder.zip')
    parser.add_argument('--dry-run', action='store_true')
    args = parser.parse_args()
    path = Path(args.env_file)
    if path.is_symlink() or not path.is_file():
        raise RuntimeError('Env file must be a regular file')
    if os.name != 'nt' and path.stat().st_mode & 0o077:
        raise RuntimeError('Env file permissions must be 600')
    values = load_env(path)
    if args.code:
        validate_code(args.code)
    credentials = credentials_from_environment()
    if not credentials['secret_id'] or not credentials['secret_key']:
        import getpass
        credentials['secret_id'] = getpass.getpass('Tencent SecretId (hidden): ').strip()
        credentials['secret_key'] = getpass.getpass('Tencent SecretKey (hidden): ').strip()
        if not credentials['secret_id'].startswith('AKID'):
            raise RuntimeError('Tencent SecretId must start with AKID')
        if not credentials['secret_key']:
            raise RuntimeError('Tencent SecretKey is empty')
    function = get_function(credentials)
    existing = current_variables(function)
    print('FUNCTION_READY: existing variables={}; target variables={}'.format(
        len(existing), len(values)
    ))
    if args.dry_run:
        print('DRY_RUN_OK: no cloud configuration changed')
        return
    env_request_id = apply(function, values, credentials)
    print('FUNCTION_ENV_APPLIED: request_id={}'.format(env_request_id))
    if args.code:
        code_request_id = apply_code(args.code, credentials)
        print('FUNCTION_CODE_APPLIED: request_id={}'.format(code_request_id))


if __name__ == '__main__':
    try:
        main()
    except Exception as error:
        print('FUNCTION_ENV_FAILED: {}'.format(type(error).__name__))
        sys.exit(1)
