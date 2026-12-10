import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CakeOrder } from './CakeOrder';

describe('CakeOrder', () => {
  let component: CakeOrder;
  let fixture: ComponentFixture<CakeOrder>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CakeOrder]
    })
    .compileComponents();

    fixture = TestBed.createComponent(CakeOrder);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
