import type { ArgumentsHost, ExceptionFilter } from "@nestjs/common";
import type { Response } from "express";
import { Catch, NotFoundException } from "@nestjs/common";
import {
    isNotFoundError,
    isValidationError,
    NotFoundError,
} from "@repo/common";
import { logRequestError } from "./logging/request-logging";
import { Responses } from "./utilities/responses";

/** Sets the status for expected errors, and hides the details of any others from the client. */
@Catch()
class ApiExceptionFilter implements ExceptionFilter {
    catch(exception: unknown, host: ArgumentsHost): void {
        const response = host.switchToHttp().getResponse<Response>();
        // Nest throws its own error when no route matches.
        const error =
            exception instanceof NotFoundException
                ? new NotFoundError("This route doesn't exist.")
                : exception;
        const isExpected = isNotFoundError(error) || isValidationError(error);

        if (!isExpected) {
            logRequestError(response, error);
        }

        if (response.headersSent) {
            response.destroy();

            return;
        }

        if (isNotFoundError(error)) {
            Responses.notFound(response, error);
        } else if (isValidationError(error)) {
            Responses.badRequest(response, error);
        } else {
            Responses.internalError(response);
        }
    }
}

export { ApiExceptionFilter };
