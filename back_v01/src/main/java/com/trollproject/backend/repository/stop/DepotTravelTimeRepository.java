package com.trollproject.backend.repository.stop;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.trollproject.backend.entity.stop.DepotTravelTime;

public interface DepotTravelTimeRepository extends JpaRepository<DepotTravelTime, Integer> {

	List<DepotTravelTime> findByStopId(Integer stopId);
	void deleteByStopId(Integer stopId);
	
	public interface DepotTimeRow {
	    Integer getStopId();
	    Integer getDepotStopId();
	    Integer getTravelTimeMinutes();
	}
	
	@Query("SELECT dtt.stopId AS stopId, cp.stopId AS depotStopId, dtt.travelTimeMinutes AS travelTimeMinutes "
	        + "FROM DepotTravelTime dtt "
	        + "JOIN ControlPoint cp ON cp.controlPointId = dtt.depotControlPointId "
	        + "WHERE LOWER(cp.pointType) = 'depo'")
	List<DepotTimeRow> findAllDepotTimes();

	@Query("SELECT dtt.stopId AS stopId, cp.stopId AS depotStopId, dtt.travelTimeMinutes AS travelTimeMinutes "
	        + "FROM DepotTravelTime dtt "
	        + "JOIN ControlPoint cp ON cp.controlPointId = dtt.depotControlPointId "
	        + "WHERE LOWER(cp.pointType) = 'depo' AND dtt.stopId = :stopId")
	List<DepotTimeRow> findDepotTimesByStopId(@Param("stopId") Integer stopId);
	
}
