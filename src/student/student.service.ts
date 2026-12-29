import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { MongoRepository } from 'typeorm';
import { CreateStudentInput } from './create-student.input';
import { Student } from './student.entity';
import { UpdateStudentInput } from './update-student.input';
import { Lesson } from '../lesson/lesson.entity';

@Injectable()
export class StudentService {
  constructor(
    @InjectRepository(Student)
    private studentRepository: MongoRepository<Student>,
    @InjectRepository(Lesson)
    private lessonRepository: MongoRepository<Lesson>,
  ) {}

  async getStudent(id: string): Promise<Student> {
    return this.studentRepository.findOneBy({ id });
  }

  async getStudents(): Promise<Student[]> {
    return this.studentRepository.find();
  }

  async createStudent(
    createStudentInput: CreateStudentInput,
  ): Promise<Student> {
    const { firstName, lastName } = createStudentInput;

    const student = this.studentRepository.create({
      id: randomUUID(),
      firstName,
      lastName,
    });

    return this.studentRepository.save(student);
  }

  async updateStudent({
    id,
    firstName,
    lastName,
  }: UpdateStudentInput): Promise<Student> {
    const student = await this.getStudent(id);
    if (!student) throw new NotFoundException('Aluno não encontrado');
    Object.assign(student, { firstName, lastName });
    return this.studentRepository.save(student);
  }

  async deleteStudent(id: string): Promise<boolean> {
    // Primeiro desmatricula, para nenhuma aula apontar para um aluno excluído.
    await this.lessonRepository.updateMany(
      { students: id },
      // Os tipos do TypeORM usam Document genérico, que rejeita $pull.
      { $pull: { students: id } as never },
    );
    const { deletedCount } = await this.studentRepository.deleteOne({ id });
    if (!deletedCount) throw new NotFoundException('Aluno não encontrado');
    return true;
  }

  async assertStudentsExist(studentIds: string[]): Promise<void> {
    const found = await this.getManyStudents(studentIds);
    if (found.length !== new Set(studentIds).size) {
      throw new BadRequestException('Aluno não encontrado');
    }
  }

  async getManyStudents(studentIds: string[]): Promise<Student[]> {
    return this.studentRepository.find({
      where: {
        id: {
          $in: studentIds,
        },
      },
    });
  }
}
