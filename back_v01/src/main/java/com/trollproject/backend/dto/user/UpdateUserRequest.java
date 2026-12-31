package com.trollproject.backend.dto.user;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record UpdateUserRequest(
		
		@NotBlank(message="Введіть логін")
		@Size(
			    min = 3, max = 32, 
			    message = "Логін має містити від 3 до 32 символів"
		)
		@Pattern(
                regexp = "^[a-zA-Z](?:[a-zA-Z0-9]|[._-](?=[a-zA-Z0-9]))*$",
                message = "Логін: лише латиниця, цифри та поодинокі . _ - не в кінці"
        )
		String login,
		
		@NotBlank(message = "Введіть ім'я")
        @Size(
        		min = 2, max = 50, 
        		message = "Ім'я має містити від 2 до 50 символів"
        )
		String firstName,
		
        @NotBlank(message = "Введіть прізвище")
        @Size(
        		min = 2, max = 50, 
        		message = "Прізвище має містити від 2 до 50 символів"
        )
		String lastName,
		
		@NotBlank(message = "Введіть email")
        @Size(
        		max = 255, 
        		message = "Email занадто довгий"
        )
        @Pattern(
                regexp = "^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$",
                message = "Некоректний формат email"
        )
		String email,
		
        @Pattern(
        		regexp = "^([0-9a-fA-F]{64})?$",
                message = "Пароль має бути у форматі 64-символьного SHA-256 hex"
        )
		String password,
		
		@Pattern(
	        		regexp = "^([0-9a-fA-F]{64})?$",
	                message = "Пароль має бути у форматі 64-символьного SHA-256 hex"
	    )
		String currentPassword
		
		) {

}
