.PHONY: dev

dev:
	@trap 'kill 0' INT; \
	cd backend && uvicorn app.main:app --reload --port 8002 & \
	cd frontend && npm run dev & \
	wait
