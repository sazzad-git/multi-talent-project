import { PartialType } from '@nestjs/swagger';
import { CreateServiceDto } from './create-service.dto';
import { IsArray, IsOptional, IsString } from 'class-validator';
import { Transform } from 'class-transformer';

export class UpdateServiceDto extends PartialType(CreateServiceDto) {
    // list of image filenames to be deleted
    @IsOptional()
    @Transform(({ value }) => {
        if (!value) return [];

        let parsed: any[] = [];

        if (typeof value === 'string') {
            const trimmed = value.trim();
            if (trimmed === '') return [];
            try {
                parsed = JSON.parse(trimmed);
            } catch (err) {
                return [];
            }
        } else if (Array.isArray(value)) {
            parsed = value;
        } else {
            return [];
        }
        return parsed;
    })
    @IsArray()
        @IsString({ each: true })
    delete_files: string[]
}
