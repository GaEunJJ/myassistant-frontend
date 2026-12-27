import apiClient from "./client";

export interface RegisterRequest {
  username: string;
  password: string;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface AuthResponse {
  accessToken: string;
}

/**
 * 회원가입 후 JWT 토큰을 반환한다.
 */
export const register = async (data: RegisterRequest): Promise<AuthResponse> => {
  const response = await apiClient.post<AuthResponse>("/api/auth/register", data);
  return response.data;
};

/**
 * 로그인 후 JWT 토큰을 반환한다.
 */
export const login = async (data: LoginRequest): Promise<AuthResponse> => {
  const response = await apiClient.post<AuthResponse>("/api/auth/login", data);
  return response.data;
};

/**
 * 소셜 로그인 1회용 코드를 JWT 토큰으로 교환한다. 코드는 한 번만 쓸 수 있고 30초 뒤 만료된다.
 *
 * @param code 로그인 성공 리다이렉트 URL(?code=)로 받은 1회용 코드
 * @returns 발급된 JWT 토큰
 */
export const exchangeOAuth2Code = async (code: string): Promise<AuthResponse> => {
  const response = await apiClient.post<AuthResponse>("/api/auth/oauth2/token", { code });
  return response.data;
};
