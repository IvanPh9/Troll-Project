package com.trollproject.backend.entity.constraint;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "globalconstraints")
public class GlobalConstraint {
	@Id
	@Column(name = "constraintcode", nullable = false, length =50)
	private String constraintCode;
	
	@Column(name = "value", nullable = false)
	private Integer value;
	
	@Column(name = "unit", nullable = false, length = 20)
	private String unit;
	
	@Column(name = "description", nullable = false, length = 255)
	private String description;
	
	public GlobalConstraint() {}

	public String getConstraintCode() {
		return constraintCode;
	}

	public void setConstraintCode(String constraintCode) {
		this.constraintCode = constraintCode;
	}

	public Integer getValue() {
		return value;
	}

	public void setValue(Integer value) {
		this.value = value;
	}

	public String getUnit() {
		return unit;
	}

	public void setUnit(String unit) {
		this.unit = unit;
	}

	public String getDescription() {
		return description;
	}

	public void setDescription(String description) {
		this.description = description;
	}
	
	
}
