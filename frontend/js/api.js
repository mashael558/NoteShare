
export const authRoutes = Object.freeze({
  register: "/api/auth/register",
  login: "/api/auth/login",
  logout: "/api/auth/logout",
  session: "/api/auth/me"
});

export class ApiError extends Error {
  constructor(status, data = null) {
    super(status ? "The server could not complete the request." : "The service could not be reached.");
    this.name = "ApiError";
    this.status = status;
    this.code = data?.code;
  }
}

export class ApiClient {
  #csrfToken = null;

  constructor(onUnauthorized) {
    this.onUnauthorized = onUnauthorized;
  }

  async request(path, {
    method = "GET",
    json,
    body,
    responseType = "json",
    requiresSession = true
  } = {}) {

    const API_BASE_URL = "http://localhost:3000";
    const url = new URL(path, API_BASE_URL);

    if (
      url.origin !== new URL(API_BASE_URL).origin ||
      !url.pathname.startsWith("/api/")
    ) {
      throw new TypeError("Use a valid /api/ endpoint.");
    }

    const headers = new Headers({
      Accept: responseType === "blob"
        ? "application/pdf"
        : "application/json"
    });

    if (json !== undefined) {
      headers.set("Content-Type", "application/json");
      body = JSON.stringify(json);
    }

    if (this.#csrfToken && !["GET", "HEAD", "OPTIONS"].includes(method)) {
      headers.set("X-CSRF-Token", this.#csrfToken);
    }

    let response;

    try {
      response = await fetch(url, {
        method,
        body,
        headers,
        credentials: "include",
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(12000)
      });
    } catch {
      throw new ApiError(0);
    }

    const csrfToken = response.headers.get("X-CSRF-Token");

    if (csrfToken !== null) {
      this.#csrfToken = csrfToken || null;
    }

    if (response.status === 401 && requiresSession) {
      this.onUnauthorized?.();
    }

    if (response.status === 204) return null;

    if (response.ok && responseType === "blob") {
      return response.blob();
    }

    const data = await response.json().catch(() => null);

    if (!response.ok || data === null) {
      throw new ApiError(response.status, data);
    }

    return data;
  }
}

export class AuthService {
  constructor(api) {
    this.api = api;
  }

  register(fields) {
    return this.api.request(authRoutes.register, {
      method: "POST",
      json: fields,
      requiresSession: false
    });
  }

  login(fields) {
    return this.api.request(authRoutes.login, {
      method: "POST",
      json: fields,
      requiresSession: false
    });
  }

  logout() {
    return this.api.request(authRoutes.logout, {
      method: "POST"
    });
  }

  async currentUser() {
    const session = await this.api.request(authRoutes.session, {
      requiresSession: false
    });

    if (
      typeof session?.user?.id !== "string" ||
      !session.user.id ||
      typeof session.user.fullName !== "string" ||
      !session.user.fullName.trim()
    ) {
      throw new ApiError(200);
    }

    return session.user;
  }
}

