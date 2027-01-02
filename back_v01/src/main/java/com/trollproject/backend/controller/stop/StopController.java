package com.trollproject.backend.controller.stop;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.trollproject.backend.dto.stop.CreateStopRequest;
import com.trollproject.backend.dto.stop.StopResponse;
import com.trollproject.backend.dto.stop.UpdateStopRequest;
import com.trollproject.backend.service.stop.StopService;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/stops")
public class StopController {
	private final StopService stopService;
	
	public StopController(StopService stopService) {
		this.stopService = stopService;
	}
	
	@GetMapping
	public List<StopResponse> getAll(){
		return stopService.getAll();
	}
	
	@GetMapping("/{id}")
	public StopResponse getById(@PathVariable Integer id) {
		return stopService.getById(id);
	}
	
	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	public StopResponse create(@Valid @RequestBody CreateStopRequest request) {
		return stopService.create(request);
	}
	
	@PutMapping("/{id}")
	public StopResponse update(@PathVariable Integer id,@Valid @RequestBody UpdateStopRequest request) {
		return stopService.update(id, request);
	}
	
	@DeleteMapping("/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void delete(@PathVariable Integer id) {
		stopService.delete(id);
	}
}
