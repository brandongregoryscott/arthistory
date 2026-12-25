import { Controller, Get } from "@nestjs/common";

const HEALTH_ROUTE = "/health";

@Controller()
class HealthController {
    @Get(HEALTH_ROUTE)
    getHealth() {
        return { ok: true };
    }
}

export { HEALTH_ROUTE, HealthController };
