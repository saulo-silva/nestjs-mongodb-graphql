import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { StudentService } from './student.service';
import { Student } from './student.entity';
import { StudentResolver } from './student.resolver';
import { Lesson } from '../lesson/lesson.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Student, Lesson])],
  providers: [StudentResolver, StudentService],
  exports: [StudentService],
})
export class StudentModule {}
