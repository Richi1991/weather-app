import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EstadoJobsPage } from './estado-jobs.page';

describe('EstadoJobsPage', () => {
  let component: EstadoJobsPage;
  let fixture: ComponentFixture<EstadoJobsPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(EstadoJobsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
