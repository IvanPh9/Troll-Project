package com.trollproject.backend.dto.auth;

import jakarta.validation.constraints.NotBlank;

public record RefreshRequest (
		
		@NotBlank(message = "Refresh token compulsory")
		String refreshToken
		
	) {}

