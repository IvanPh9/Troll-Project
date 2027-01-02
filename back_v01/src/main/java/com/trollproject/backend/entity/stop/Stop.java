package com.trollproject.backend.entity.stop;

import java.math.BigDecimal;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "stops")
public class Stop {
	
	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	@Column(name = "stopid", nullable = false)
	private Integer stopId;
	
	@Column(name = "name", nullable = false, length = 255)
	private String name;
	
	@Column(name = "directioncode", nullable = false)
	private Integer directionCode;
	
	@Column(name = "directioncomment", length = 255)
	private String directionComment;
	
	@Column(name = "latitude", precision = 9, scale = 6)
	private BigDecimal latitude;
	
	@Column(name = "longitude", precision = 9, scale = 6)
	private BigDecimal longitude;
	
	@Column(name = "platformscount", nullable = false)
	private Integer platformsCount;
	
	public Stop() {}

	public String getName() {
		return name;
	}

	public void setName(String name) {
		this.name = name;
	}

	public Integer getDirectionCode() {
		return directionCode;
	}

	public void setDirectionCode(Integer directionCode) {
		this.directionCode = directionCode;
	}

	public String getDirectionComment() {
		return directionComment;
	}

	public void setDirectionComment(String directionComment) {
		this.directionComment = directionComment;
	}

	public BigDecimal getLatitude() {
		return latitude;
	}

	public void setLatitude(BigDecimal latitude) {
		this.latitude = latitude;
	}

	public BigDecimal getLongitude() {
		return longitude;
	}

	public void setLongitude(BigDecimal longitude) {
		this.longitude = longitude;
	}

	public Integer getPlatformsCount() {
		return platformsCount;
	}

	public void setPlatformsCount(Integer platformsCount) {
		this.platformsCount = platformsCount;
	}

	public Integer getStopId() {
		return stopId;
	}
	
	
}
