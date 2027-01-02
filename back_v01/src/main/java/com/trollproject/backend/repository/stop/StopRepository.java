package com.trollproject.backend.repository.stop;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import com.trollproject.backend.entity.stop.Stop;

public interface StopRepository extends JpaRepository<Stop, Integer> {

	List<Stop> findAllByOrderByNameAscDirectionCodeAsc();
	boolean existsByNameIgnoreCaseAndDirectionCode(String name, Integer directionCode);
	boolean existsByNameIgnoreCaseAndDirectionCodeAndStopIdNot(String name, Integer directionCode, Integer stopId);
	
}
