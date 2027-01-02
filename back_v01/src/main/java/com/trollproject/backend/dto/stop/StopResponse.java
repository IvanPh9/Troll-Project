package com.trollproject.backend.dto.stop;

import java.math.BigDecimal;
import java.util.Map;

import com.trollproject.backend.entity.stop.Stop;

public record StopResponse(
		
		Integer stopId,
		String name,
		String type,
		Integer directionCode,
		String directionComment,
		BigDecimal latitude,
		BigDecimal longitude,
		Integer platformsCount,
		Map<Integer, Integer> depotTravelTimes
		
		) {
	
	public static StopResponse fromEntity(Stop stop, String type, Map<Integer, Integer> depotTravelTimes) {
		
		if (stop == null) {
			return null;
		}
		
		if (type == null || type.isBlank()) {
			type = "normal";
		}
		
		String directionComment = stop.getDirectionComment();
		if (directionComment == null) {
			directionComment = "";
		}
		
		if (depotTravelTimes == null) {
			depotTravelTimes = Map.of();
		}
		
		
		return new StopResponse(
				
				stop.getStopId(),
				stop.getName(),
				type,
				stop.getDirectionCode(),
				directionComment,
				stop.getLatitude(),
				stop.getLongitude(),
				stop.getPlatformsCount(),
				depotTravelTimes
				
				);
	}

}
