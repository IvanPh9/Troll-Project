package com.trollproject.backend.entity.stop;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "controlpoints")
public class ControlPoint {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	@Column(name = "controlpointid", nullable = false)
	private Integer controlPointId;
	
	@Column(name = "stopid", nullable = false)
	private Integer stopId;
	
	@Column(name = "pointtype", length = 50)
	private String pointType;

	public ControlPoint() {}
	
	public Integer getControlPointId() {
		return controlPointId;
	}

	public String getPointType() {
		return pointType;
	}

	public void setPointType(String pointType) {
		this.pointType = pointType;
	}

	public Integer getStopId() {
		return stopId;
	}

	public void setStopId(Integer stopId) {
		this.stopId = stopId;
	}
	
	
}
