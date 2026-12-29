import { InputType, Field, ID } from '@nestjs/graphql';
import { MinLength, MaxLength, IsUUID, ArrayMaxSize } from 'class-validator';

@InputType()
export class CreateStudentInput {
  @MinLength(1)
  @MaxLength(100)
  @Field()
  firstName: string;

  @MinLength(1)
  @MaxLength(100)
  @Field()
  lastName: string;

  @IsUUID('4', { each: true })
  @ArrayMaxSize(200)
  @Field(() => [ID], {
    defaultValue: [],
    description: 'Aulas em que o aluno será matriculado',
  })
  enrollIn: string[];
}
