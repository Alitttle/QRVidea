type RequestConfig = {
	params?: Record<string, unknown>
	headers?: Record<string, string>
	data?: unknown
}

function buildUrl(url: string, params?: Record<string, unknown>): string {
	const resolved = new URL(url, typeof window !== 'undefined' ? window.location.href : 'http://localhost')
	if (!params) {
		return resolved.toString()
	}
	Object.entries(params).forEach(([key, value]) => {
		if (value === undefined || value === null) {
			return
		}
		resolved.searchParams.set(key, typeof value === 'object' ? JSON.stringify(value) : String(value))
	})
	return resolved.toString()
}

function parseBody(contentType: string, text: string): unknown {
	if (!text) {
		return text
	}
	const isJson = contentType.includes('application/json')
	const trimmed = text.trim()
	if (isJson || trimmed.startsWith('{') || trimmed.startsWith('[')) {
		try {
			return JSON.parse(trimmed)
		} catch {
			return text
		}
	}
	return text
}

async function request(url: string, method: string, config: RequestConfig = {}, body?: unknown) {
	const headers: Record<string, string> = { ...(config.headers || {}) }
	const payload = body ?? config.data
	let fetchBody: string | undefined
	if (payload !== undefined && method !== 'GET' && method !== 'HEAD') {
		if (!headers['Content-Type'] && !headers['content-type']) {
			headers['Content-Type'] = 'application/json'
		}
		fetchBody = typeof payload === 'string' ? payload : JSON.stringify(payload)
	}

	const res = await fetch(buildUrl(url, config.params), {
		method,
		headers,
		body: fetchBody
	})
	const contentType = res.headers.get('content-type') || ''
	const text = await res.text()
	const data = parseBody(contentType, text)
	if (!res.ok) {
		return Promise.reject({
			response: { data, status: res.status },
			message: res.statusText,
			statusCode: res.status
		})
	}
	return data
}

const client = {
	get<T = unknown>(url: string, config?: RequestConfig): Promise<T> {
		return request(url, 'GET', config) as Promise<T>
	},
	post<T = unknown>(url: string, data?: unknown, config?: RequestConfig): Promise<T> {
		return request(url, 'POST', config, data) as Promise<T>
	},
	put<T = unknown>(url: string, data?: unknown, config?: RequestConfig): Promise<T> {
		return request(url, 'PUT', config, data) as Promise<T>
	},
	delete<T = unknown>(url: string, config?: RequestConfig): Promise<T> {
		return request(url, 'DELETE', config) as Promise<T>
	}
}

export default client
