package com.trollproject.backend.service.stop;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.trollproject.backend.dto.stop.CreateStopRequest;
import com.trollproject.backend.dto.stop.StopResponse;
import com.trollproject.backend.dto.stop.UpdateStopRequest;
import com.trollproject.backend.entity.stop.ControlPoint;
import com.trollproject.backend.entity.stop.DepotTravelTime;
import com.trollproject.backend.entity.stop.Stop;
import com.trollproject.backend.repository.stop.ControlPointRepository;
import com.trollproject.backend.repository.stop.DepotTravelTimeRepository;
import com.trollproject.backend.repository.stop.DepotTravelTimeRepository.DepotTimeRow;
import com.trollproject.backend.repository.stop.StopRepository;


@Service
public class StopService {
	
	private StopRepository stopRepository;
	private ControlPointRepository controlPointRepository;
	private DepotTravelTimeRepository depotTravelTimeRepository;
	
	public StopService (
			StopRepository stopRepository, 
			ControlPointRepository controlPointRepository, 
			DepotTravelTimeRepository depotTravelTimeRepository
			
			) {
		
		this.stopRepository = stopRepository;
		this.controlPointRepository = controlPointRepository;
		this.depotTravelTimeRepository =depotTravelTimeRepository;
		
	}
	
	private String normalizeType(String type) {
		return type == null || type.isBlank() ? "normal" : type.trim().toLowerCase();
	}
	
	private boolean validateCoordinatesNotZero(BigDecimal lat, BigDecimal lng) {
		
		if (lat.compareTo(BigDecimal.ZERO) == 0 && lng.compareTo(BigDecimal.ZERO) == 0) {
			
			throw new ResponseStatusException( HttpStatus.BAD_REQUEST, "Coordinates (0, 0) are not allowed");
			
		}
		
		return true;
	}
	
	private String resolveType(List<ControlPoint> points) {
		
		if(points == null || points.isEmpty()) {
			return "normal";
		}
		
		boolean isEnd = false;
		for (ControlPoint cp : points) {
			if("depo".equalsIgnoreCase(cp.getPointType())) {
				return "depo";
			}
			if("end".equalsIgnoreCase(cp.getPointType())) {
				isEnd = true;
			}
		}
		
		return isEnd ? "end" : "normal";
		
	}
	
	private boolean syncDepotFlag(Integer stopId, String type) {
		
		ControlPoint isExist = controlPointRepository.findFirstByStopIdAndPointTypeIgnoreCase(stopId, "depo").orElse(null);
		
		boolean flag = false;
		
		if (isExist == null && "depo".equals(type)) {
			ControlPoint newCp = new ControlPoint();
			newCp.setStopId(stopId);
			newCp.setPointType(type);
			controlPointRepository.save(newCp);
			flag = true;
		}
		
		if(isExist != null && !"depo".equals(type)) {
			controlPointRepository.deleteByStopIdAndPointTypeIgnoreCase(stopId, "depo");
			flag = true;
		}
		
		
		return flag;
	}
	
	private boolean syncDepotTravelTimes(Integer stopId, String type, Map<Integer, Integer> depotTravelTimes) {
		
		boolean flag = false;
		
		if ("depo".equals(type)) {
			depotTravelTimeRepository.deleteByStopId(stopId);
			flag = true;
			return flag;
		}
		
		if (depotTravelTimes == null) {
			
			return flag;
		}
		
		 Map<Integer, Integer> targetByCpId = new LinkedHashMap<>();
		 
		 for (Map.Entry<Integer, Integer> entry: depotTravelTimes.entrySet()) {
			 
			 Integer depotStopId = entry.getKey();
			 Integer minutes = entry.getValue();
			 
			 if (depotStopId == null || depotStopId <= 0) {
				 throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Depot stop ID must be positive");
			 }
			 if (depotStopId.equals(stopId)) {
				 throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Stop cannot reference itself as a depot");
			 }
			 if (minutes == null || minutes < 0) {
				 throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Travel time must be non-negative");
			 }
			 
			 ControlPoint depotCp = controlPointRepository.findFirstByStopIdAndPointTypeIgnoreCase(depotStopId, "depo")
					 .orElseThrow(() -> 
					 new  ResponseStatusException(HttpStatus.BAD_REQUEST, "Depot not found for stopId: " + depotStopId
							 ));
			
			 targetByCpId.put(depotCp.getControlPointId(), minutes);
		 }
		 
		 List<DepotTravelTime> existingList = depotTravelTimeRepository.findByStopId(stopId);
		 
		 Map<Integer, DepotTravelTime> existingByCpId = new HashMap<>();
		 for (DepotTravelTime dtt : existingList ) {
			 existingByCpId.put(dtt.getDepotControlPointId(), dtt);
		 }
		 
		 for (DepotTravelTime oldItem : existingList) {
			 if(!targetByCpId.containsKey(oldItem.getDepotControlPointId())) {
				 depotTravelTimeRepository.delete(oldItem);
			 }
		 }
		 
		 List<DepotTravelTime> toSave = new ArrayList<>();
		 for (Map.Entry<Integer, Integer> target : targetByCpId.entrySet()) {
			 Integer cpId = target.getKey();
			 Integer minutes = target.getValue();
			 
			 DepotTravelTime item = existingByCpId.get(cpId);
			 if (item == null) {
				 item = new DepotTravelTime();
				 item.setStopId(stopId);
				 item.setDepotControlPointId(cpId);
			 }
			 if (!minutes.equals(item.getTravelTimeMinutes())) {
				 item.setTravelTimeMinutes(minutes);
				 toSave.add(item);
			 }
			 
		 }
		 
		 if (!toSave.isEmpty()) {
			 depotTravelTimeRepository.saveAll(toSave);
			 flag = true;
		 }
		

		return flag;
	}
	
	@Transactional(readOnly = true)
	public List<StopResponse> getAll(){
		List<Stop> stops = stopRepository.findAllByOrderByNameAscDirectionCodeAsc();
		List<ControlPoint> allCps = controlPointRepository.findAll();
		List<DepotTimeRow> allTimes = depotTravelTimeRepository.findAllDepotTimes();
		
		Map<Integer, List<ControlPoint>> cpsByStopId = new HashMap<>();
		
		for (ControlPoint cp : allCps) {
			if (!cpsByStopId.containsKey(cp.getStopId())) {
				cpsByStopId.put(cp.getStopId(), new ArrayList<>());
			}
			
			cpsByStopId.get(cp.getStopId()).add(cp);
			
		}
		
		Map<Integer,  Map<Integer, Integer>> timesByStopId = new HashMap<>();
		for (DepotTimeRow row : allTimes) {
			if (!timesByStopId.containsKey(row.getStopId())) {
				timesByStopId.put(row.getStopId(), new LinkedHashMap<>());
			}
			
			timesByStopId.get(row.getStopId()).put(row.getDepotStopId(), row.getTravelTimeMinutes());
		}
		
		List<StopResponse> result = new ArrayList<>();
		for (Stop stop: stops) {
			String type = resolveType(cpsByStopId.get(stop.getStopId()));
			Map<Integer, Integer> depotTimes = timesByStopId.getOrDefault(stop.getStopId(), Map.of());
			result.add(StopResponse.fromEntity(stop, type, depotTimes));
		}
		
		return result;
	}
	
	@Transactional(readOnly = true) 
	public StopResponse getById(Integer id) {
		if (id == null || id <= 0) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Incorrect stop ID");
		}
		
		Stop stop = stopRepository.findById(id).orElseThrow(() ->
				new ResponseStatusException(HttpStatus.NOT_FOUND, "Stop not found")
				);
		
		List<ControlPoint> stopsCps = controlPointRepository.findByStopId(id);
		String type = resolveType(stopsCps);
		
		Map<Integer, Integer> depotTimes = new LinkedHashMap<>();
		for (DepotTimeRow row : depotTravelTimeRepository.findDepotTimesByStopId(id)) {
			depotTimes.put(row.getDepotStopId(), row.getTravelTimeMinutes());
		}
		
		return StopResponse.fromEntity(stop, type, depotTimes);
	}
	
	@Transactional
	public StopResponse create(CreateStopRequest request) {
		String name = request.name().trim();
		String type = normalizeType(request.type());
		String comment = request.directionComment() == null ? "" : request.directionComment().trim();
		
		validateCoordinatesNotZero(request.latitude(), request.longitude());
		
		if (stopRepository.existsByNameIgnoreCaseAndDirectionCode(name, request.directionCode())) {
			 throw new ResponseStatusException(HttpStatus.CONFLICT, "Stop with this name and direction code already exists");
		}
		
		Stop stop = new Stop();
		stop.setName(name);
		stop.setDirectionCode(request.directionCode());
		stop.setDirectionComment(comment);
		stop.setLatitude(request.latitude());
		stop.setLongitude(request.longitude());
		stop.setPlatformsCount(request.platformsCount());
		
		Stop saved = stopRepository.save(stop);
		
		syncDepotFlag(saved.getStopId(), type);
		syncDepotTravelTimes(saved.getStopId(), type, request.depotTravelTimes());
		
		return getById(saved.getStopId());
	}
	
	@Transactional
	public StopResponse update(Integer id, UpdateStopRequest request) {
		if (id == null || id <= 0) {
			 throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Incorrect stop ID");
		}
		
		Stop stop = stopRepository.findById(id).orElseThrow(() -> 
		
		new ResponseStatusException(HttpStatus.NOT_FOUND, "Stop not found")
		);
		
		String name = request.name().trim();
		String type = normalizeType(request.type());
		String comment = request.directionComment() == null ? "" : request.directionComment().trim();
		
		validateCoordinatesNotZero(request.latitude(), request.longitude());
		
		if (stopRepository.existsByNameIgnoreCaseAndDirectionCodeAndStopIdNot(name, request.directionCode(), id)) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "Stop with this name and direction code already exists");
		}
		
		stop.setName(name);
	    stop.setDirectionCode(request.directionCode());
	    stop.setDirectionComment(comment);
	    stop.setLatitude(request.latitude());
	    stop.setLongitude(request.longitude());
	    stop.setPlatformsCount(request.platformsCount());

	    Stop saved = stopRepository.save(stop);

	    syncDepotFlag(saved.getStopId(), type);
	    syncDepotTravelTimes(saved.getStopId(), type, request.depotTravelTimes());

	    return getById(saved.getStopId());
		
	}
	
	@Transactional
	public void delete(Integer id) {
		if (id == null || id <= 0) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Incorrect stop ID");
		}
		
		if (!stopRepository.existsById(id)) {
			 throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Stop not found");
		}
		
		try {
			stopRepository.deleteById(id);
			stopRepository.flush();
		} catch (DataIntegrityViolationException ex) {
			 throw new ResponseStatusException(HttpStatus.CONFLICT, "Cannot delete stop used in routes or schedules");
		}
	}

}
