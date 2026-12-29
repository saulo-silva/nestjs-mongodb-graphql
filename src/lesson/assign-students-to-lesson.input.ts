import { InputType, Field, ID } from '@nestjs/graphql';
import { IsUUID, ArrayMaxSize } from 'class-validator';

@InputType()
export class AssignStudentsToLessonInput {
  @IsUUID()
  @Field(type => ID)
  lessonId: string;

  @IsUUID('4', { each: true })
  @ArrayMaxSize(200)
  @Field(type => [ID])
  studentIds: string[];
}
