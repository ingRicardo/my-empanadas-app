import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EmpanadasList } from './empanadas-list';

describe('EmpanadasList', () => {
  let component: EmpanadasList;
  let fixture: ComponentFixture<EmpanadasList>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EmpanadasList]
    })
    .compileComponents();

    fixture = TestBed.createComponent(EmpanadasList);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
