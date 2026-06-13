import {IsString, IsNotEmpty } from 'class-validator';

export class UpdateRequirementsDto {

  user_id?: string
  order_id?:  string

  @IsNotEmpty() 
  @IsString()
  project_brief: string;

  upload_reference_tracks: string[];  // Array of strings for file URLs or filenames
}
