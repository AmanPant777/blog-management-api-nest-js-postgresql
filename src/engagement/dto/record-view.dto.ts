import {
  IsUUID,
} from 'class-validator';

export class RecordViewDto {
  @IsUUID()
  visitorId: string;
}
