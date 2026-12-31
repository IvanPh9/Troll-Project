package com.trollproject.backend.dto.constraint;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record UpdateConstraintRequest(
		
		@NotNull(message = "Value is required")
		@Min(value = 0, message = "Value must be greater than or equal to 0")
		Integer value,
		
		@Size(max = 20, message = "Unit must not exceed 20 characters")
		@Pattern(regexp = "^(?i)(min|hours|count)$", message = "Allowed units: min, hours, count")
		String unit,
		
		@Size(max = 255, message = "Description must not exceed 255 characters")
		String description
		
		) {

}
