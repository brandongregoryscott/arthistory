import type { Home } from "@repo/common";
import { Controller, Get, Inject, UseInterceptors } from "@nestjs/common";
import { GET_HOME_ROUTE } from "@repo/common";
import { ApiResponseInterceptor } from "../utilities/api-response-interceptor";
import { HomeService } from "./home-service";

@Controller()
@UseInterceptors(ApiResponseInterceptor)
class HomeController {
    readonly #homeService: HomeService;

    constructor(@Inject(HomeService) homeService: HomeService) {
        this.#homeService = homeService;
    }

    @Get(GET_HOME_ROUTE)
    async get(): Promise<Home> {
        return this.#homeService.get();
    }
}

export { HomeController };
