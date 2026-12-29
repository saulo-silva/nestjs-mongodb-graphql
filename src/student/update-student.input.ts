import { InputType, Field, ID } from '@nestjs/graphql';
import { IsUUID } from 'class-validator';
import { CreateStudentInput } from './create-student.input';

@InputType()
export class UpdateStudentInput extends CreateStudentInput {
  @IsUUID()
  @Field(type => ID)
  id: string;
}
