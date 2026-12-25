import type {
    CallHandler,
    ExecutionContext,
    NestInterceptor,
} from "@nestjs/common";
import type { ApiSuccessResponse } from "@repo/common";
import type { Observable } from "rxjs";
import { Injectable } from "@nestjs/common";
import { map } from "rxjs";

/** Wraps what a controller returns in the `{ data, error }` shape the web app expects. */
@Injectable()
class ApiResponseInterceptor<T> implements NestInterceptor<
    T,
    ApiSuccessResponse<T>
> {
    intercept(
        _context: ExecutionContext,
        next: CallHandler<T>
    ): Observable<ApiSuccessResponse<T>> {
        return next.handle().pipe(map((data) => ({ data, error: null })));
    }
}

export { ApiResponseInterceptor };
