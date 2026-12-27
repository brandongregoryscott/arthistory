import type { MiddlewareConsumer, NestModule } from "@nestjs/common";
import { Module, RequestMethod } from "@nestjs/common";
import {
    GET_SHARED_ARTIST_IMAGE_ROUTE,
    GET_SHARED_ARTIST_PAGE_ROUTE,
    REQUEST_ARTIST_ROUTE,
} from "@repo/common";
import { ArtistModule } from "./artists/artist-module";
import { HEALTH_ROUTE, HealthController } from "./health-controller";
import { ShareModule } from "./share/share-module";
import { StoryModule } from "./stories/story-module";
import { SyncModule } from "./sync/sync-module";
import { rateLimiters } from "./utilities/rate-limiters";

@Module({
    controllers: [HealthController],
    imports: [ArtistModule, ShareModule, StoryModule, SyncModule],
})
class AppModule implements NestModule {
    configure(consumer: MiddlewareConsumer) {
        // Middleware rather than a guard, so requests that match no route count too.
        consumer
            .apply(rateLimiters.read)
            .exclude(
                HEALTH_ROUTE,
                // The web host proxies every visit to an artist page here, from a few addresses.
                GET_SHARED_ARTIST_IMAGE_ROUTE,
                GET_SHARED_ARTIST_PAGE_ROUTE
            )
            .forRoutes("{*path}");
        consumer.apply(rateLimiters.request).forRoutes({
            method: RequestMethod.POST,
            path: REQUEST_ARTIST_ROUTE,
        });
    }
}

export { AppModule };
