package com.trollproject.backend.dto;

import jakarta.validation.constraints.NotBlank;

public record RefreshRequest (
		
		@NotBlank(message = "Refresh token compulsory")
		String refreshToken
		
	) {}

