import { ComponentFixture, TestBed } from '@angular/core/testing';

import { GenOrderFromService } from './CakeOrder';

describe('GenOrderFromService', () => {
  let component: GenOrderFromService;
  let fixture: ComponentFixture<GenOrderFromService>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GenOrderFromService]
    })
    .compileComponents();

    fixture = TestBed.createComponent(GenOrderFromService);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
