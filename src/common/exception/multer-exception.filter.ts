import { ArgumentsHost, BadRequestException, Catch } from "@nestjs/common";
import { BaseExceptionFilter } from "@nestjs/core";

@Catch(Error)
export class FileUploadExceptionFilter extends BaseExceptionFilter {
  catch(exception: Error, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse();
    const status = exception instanceof Error ? 400 : 500;  // Bad request if error occurs in validation
    throw new BadRequestException(exception.message);
    // response.status(status).json({
    //   statusCode: status,
    //   message: exception.message,
    // });
  }
}
