import {IsOptional,IsString,IsUrl,MaxLength} from 'class-validator'

export class UpdateProfileDto {
    @IsOptional()
    @IsString()
    @MaxLength(500)
    bio?:string;

    @IsOptional()
    @IsUrl()
    website?:string

    @IsOptional()
    @IsString()
    @MaxLength(100)
    location?:string

    @IsOptional()
    @IsUrl()
    avatar?:string
}