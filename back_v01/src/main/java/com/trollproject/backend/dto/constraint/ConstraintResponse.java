package com.trollproject.backend.dto.constraint;

import com.trollproject.backend.entity.constraint.GlobalConstraint;

public record ConstraintResponse(
		
		String constraintCode,
		Integer value,
		String unit,
		String description
		
		) {
	
	public static ConstraintResponse fromEntity(GlobalConstraint entity) {
		
		if (entity == null) {
			return null;
		}
		
		return new ConstraintResponse(
				
				entity.getConstraintCode(),
				entity.getValue(),
				entity.getUnit(),
				entity.getDescription()
		
			);
				
	}
}
