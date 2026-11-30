import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';

import { Chatbot } from './chatbot';
import { ChatbotService, ChatResponse } from '../../../core/services/chatbot';

describe('Chatbot', () => {
  let component: Chatbot;
  let fixture: ComponentFixture<Chatbot>;
  let chatbotServiceSpy: jasmine.SpyObj<ChatbotService>;

  beforeEach(async () => {
    chatbotServiceSpy = jasmine.createSpyObj<ChatbotService>('ChatbotService', [
      'enviarTexto',
      'enviarAudio',
    ]);

    chatbotServiceSpy.enviarTexto.and.returnValue(
      of({ respuesta: 'Respuesta de prueba' } as ChatResponse)
    );
    chatbotServiceSpy.enviarAudio.and.returnValue(
      of({
        transcripcion: 'Hola desde voz',
        respuesta: 'Respuesta a voz',
      } as ChatResponse)
    );

    await TestBed.configureTestingModule({
      imports: [Chatbot],
      providers: [{ provide: ChatbotService, useValue: chatbotServiceSpy }],
    }).compileComponents();

    fixture = TestBed.createComponent(Chatbot);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should toggle chat open state', () => {
    expect(component.isOpen).toBeFalse();
    component.toggleChat();
    expect(component.isOpen).toBeTrue();
  });

  it('should not send empty message', () => {
    component.inputText = '   ';
    component.sendMessage();
    expect(chatbotServiceSpy.enviarTexto).not.toHaveBeenCalled();
  });

  it('should send text message and append assistant response', () => {
    component.inputText = 'Quiero ver habitaciones';
    component.sendMessage();

    expect(chatbotServiceSpy.enviarTexto).toHaveBeenCalledWith('Quiero ver habitaciones');
    expect(component.messages.some((m) => m.sender === 'user' && m.text === 'Quiero ver habitaciones')).toBeTrue();
    expect(component.messages.some((m) => m.sender === 'assistant' && m.text === 'Respuesta de prueba')).toBeTrue();
    expect(component.loading).toBeFalse();
  });

  it('should handle error when sending text message fails', () => {
    chatbotServiceSpy.enviarTexto.and.returnValue(
      throwError(() => new Error('Error de red'))
    );

    component.inputText = 'Hola';
    component.sendMessage();

    expect(component.loading).toBeFalse();
    expect(
      component.messages.some((m) =>
        m.text.includes('No pude procesar tu mensaje')
      )
    ).toBeTrue();
  });

  it('should handle empty audio blob in processAudio', () => {
    const emptyBlob = new Blob([], { type: 'audio/webm' });
    component.processAudio(emptyBlob);

    expect(chatbotServiceSpy.enviarAudio).not.toHaveBeenCalled();
    expect(
      component.messages.some((m) => m.text.includes('No pude detectar audio'))
    ).toBeTrue();
  });

  it('should format price, total, status and title lines in formatMessage', () => {
    const formatted = component.formatMessage(
      'Habitaciones disponibles\n💰 S/ 250.00 por noche\n💳 Total: S/ 500.00\n🟡 Estado: PENDIENTE'
    );

    expect(formatted.some((l) => l.type === 'title')).toBeTrue();
    expect(formatted.some((l) => l.type === 'price')).toBeTrue();
    expect(formatted.some((l) => l.type === 'total')).toBeTrue();
    expect(formatted.some((l) => l.type === 'status')).toBeTrue();
  });
});