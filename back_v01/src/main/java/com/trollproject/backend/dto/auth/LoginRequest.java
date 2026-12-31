package com.trollproject.backend.dto.auth;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record LoginRequest(
		
		@NotBlank
		String login,
		
		@NotBlank
		@Pattern(regexp = "^[0-9a-fA-F]{64}$")
		String password
		
		) {

}
