import { Resolver, Mutation, Args, Query, ID } from '@nestjs/graphql';
import { ParseUUIDPipe } from '@nestjs/common';
import { StudentType } from './student.type';
import { CreateStudentInput } from './create-student.input';
import { StudentService } from './student.service';
import { UpdateStudentInput } from './update-student.input';

@Resolver(of => StudentType)
export class StudentResolver {
  constructor(private studentService: StudentService) {}

  @Query(returns => StudentType)
  async student(@Args('id') id: string) {
    return this.studentService.getStudent(id);
  }

  @Query(returns => [StudentType])
  async students() {
    return this.studentService.getStudents();
  }

  @Mutation(returns => StudentType)
  async createStudent(
    @Args('createStudentInput') createStudentInput: CreateStudentInput,
  ) {
    return this.studentService.createStudent(createStudentInput);
  }

  @Mutation(returns => StudentType)
  async updateStudent(
    @Args('updateStudentInput') updateStudentInput: UpdateStudentInput,
  ) {
    return this.studentService.updateStudent(updateStudentInput);
  }

  @Mutation(returns => Boolean)
  async deleteStudent(
    @Args('id', { type: () => ID }, ParseUUIDPipe) id: string,
  ) {
    return this.studentService.deleteStudent(id);
  }
}
