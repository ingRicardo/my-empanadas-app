import { TestBed } from '@angular/core/testing';

import { GenerateEmpanadaOrder } from './generate-empanada-order.js';

describe('GenerateEmpanadaOrder', () => {
  let service: GenerateEmpanadaOrder;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(GenerateEmpanadaOrder);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
