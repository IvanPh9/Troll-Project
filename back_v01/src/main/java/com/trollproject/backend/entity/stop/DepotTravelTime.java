package com.trollproject.backend.entity.stop;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "depottraveltime")
public class DepotTravelTime {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	@Column(name = "depottraveltimeid", nullable = false)
	private Integer depotTravelTimeId;
	
	@Column(name = "stopid", nullable = false)
	private Integer stopId;
	
	@Column(name = "depotcontrolpointid", nullable = false)
	private Integer depotControlPointId;
	
	@Column(name = "traveltimeminutes", nullable = false)
	private Integer travelTimeMinutes;
	
	public DepotTravelTime() {}

	public Integer getStopId() {
		return stopId;
	}

	public void setStopId(Integer stopId) {
		this.stopId = stopId;
	}

	public Integer getDepotControlPointId() {
		return depotControlPointId;
	}

	public void setDepotControlPointId(Integer depotControlPointId) {
		this.depotControlPointId = depotControlPointId;
	}

	public Integer getTravelTimeMinutes() {
		return travelTimeMinutes;
	}

	public void setTravelTimeMinutes(Integer travelTimeMinutes) {
		this.travelTimeMinutes = travelTimeMinutes;
	}

	public Integer getDepotTravelTimeId() {
		return depotTravelTimeId;
	}
	
	
	
}
