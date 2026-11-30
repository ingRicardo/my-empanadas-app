import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EmpanadaSelect } from './empanada-select';

describe('EmpanadaSelect', () => {
  let component: EmpanadaSelect;
  let fixture: ComponentFixture<EmpanadaSelect>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EmpanadaSelect]
    })
    .compileComponents();

    fixture = TestBed.createComponent(EmpanadaSelect);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
