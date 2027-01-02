package com.trollproject.backend.repository.stop;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.trollproject.backend.entity.stop.ControlPoint;

public interface ControlPointRepository extends JpaRepository<ControlPoint, Integer> {

	Optional<ControlPoint> findFirstByStopIdAndPointTypeIgnoreCase(Integer stopId, String pointType);
	List<ControlPoint> findByStopId(Integer stopId);
	void deleteByStopIdAndPointTypeIgnoreCase(Integer stopId, String pointType);
	
}
