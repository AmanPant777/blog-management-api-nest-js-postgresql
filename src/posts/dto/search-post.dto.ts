import {IsOptional,IsString,IsInt,Min,Max,IsUUID,IsIn} from 'class-validator'

import {Type} from 'class-transformer'


export class SearchPostDto {
    @IsOptional()
    @IsString()
    search?:string
    
    @IsOptional()
    @IsUUID()
    categoryId?:string

    @IsOptional()
    @IsUUID()
    tagId?:string

    @IsOptional()
    @Type(()=>Number)
    @IsInt()
    @Min(1)
    page=1;

    @IsOptional()
    @Type(()=>Number)
    @IsInt()
    @Min(1)
    @Max(50)
    limit = 10;

    @IsOptional()
    @IsIn(['newest','oldest','popular'])
    sort = 'newest';
}