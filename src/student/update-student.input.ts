import { InputType, Field, ID } from '@nestjs/graphql';
import { IsUUID, ArrayMaxSize } from 'class-validator';
import { CreateStudentInput } from './create-student.input';

// Matrículas chegam como diferença (entrar/sair), não como lista completa:
// assim uma edição não desfaz matrículas feitas em outra aba.
@InputType()
export class UpdateStudentInput extends CreateStudentInput {
  @IsUUID()
  @Field(type => ID)
  id: string;

  @IsUUID('4', { each: true })
  @ArrayMaxSize(200)
  @Field(() => [ID], {
    defaultValue: [],
    description: 'Aulas das quais o aluno será desmatriculado',
  })
  unenrollFrom: string[];
}
