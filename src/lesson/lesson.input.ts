import { InputType, ID, Field } from '@nestjs/graphql';
import {
  MinLength,
  MaxLength,
  IsDateString,
  IsUUID,
  ArrayMaxSize,
} from 'class-validator';

@InputType()
export class CreateLessonInput {
  @MinLength(1)
  @MaxLength(100)
  @Field()
  name: string;

  @IsDateString()
  @Field()
  startDate: string;

  @IsDateString()
  @Field()
  endDate: string;

  @IsUUID('4', { each: true })
  @ArrayMaxSize(200)
  @Field(() => [ID], { defaultValue: [] })
  students: string[];
}
