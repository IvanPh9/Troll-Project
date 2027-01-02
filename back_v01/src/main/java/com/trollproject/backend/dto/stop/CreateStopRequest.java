package com.trollproject.backend.dto.stop;

import java.math.BigDecimal;
import java.util.Map;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record CreateStopRequest(
		
		@NotBlank(message = "Stop name is required")
		@Size(min = 2, max = 100, message = "Stop name must be between 2 and 100 characters")
		String name,
		
		@Pattern(regexp = "^(?i)(normal|depo)$", message = "Stop type must be normal or depo")
		String type,
		
		@NotNull(message = "Direction code is required")
		@Min(value = 1, message = "Direction code must be at least 1")
		Integer directionCode,
		
		@Size(max = 255, message = "Direction comment must not exceed 255 characters")
		String directionComment,
		
		@NotNull(message = "Latitude is required")
		@DecimalMin(value = "-90.0", message = "Latitude must be between -90 and 90")
		@DecimalMax(value = "90.0", message = "Latitude must be between -90 and 90")
		BigDecimal latitude,
		
		@NotNull(message = "Longitude is required")
		@DecimalMin(value = "-180.0", message = "Longitude must be between -180 and 180")
		@DecimalMax(value = "180.0", message = "Longitude must be between -180 and 180")
		BigDecimal longitude,
		
		@NotNull(message = "Platforms count is required")
		@Min(value = 1, message = "Platforms count must be at least 1")
		Integer platformsCount,
		
		Map<Integer, Integer> depotTravelTimes
		
		) {

}
