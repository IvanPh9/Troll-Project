package com.trollproject.backend.dto.constraint;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record CreateConstraintRequest(
		
		@NotBlank(message = "Constraint code is required")  
		@Size(max = 50, message = "Constraint code must not exceed 50 characters")
		@Pattern(regexp = "^[A-Za-z][A-Za-z0-9_]*$", message = "Constraint code must start with a letter and contain only Latin letters, digits, and underscores")
		String constraintCode,
		
		@NotNull(message = "Value is required")
		@Min(value = 0, message = "Value must be greater than or equal to 0")
		Integer value,
		
		@NotBlank(message = "Unit is required")
		@Size(max = 20, message = "Unit must not exceed 20 characters") 
		@Pattern(regexp = "^(?i)(min|hours|count)$", message = "Allowed units: min, hours, count")
		String unit,
		
		@NotBlank(message = "Description is required")
		@Size(max = 255, message = "Description must not exceed 255 characters")
		String description
		
		) {

}
