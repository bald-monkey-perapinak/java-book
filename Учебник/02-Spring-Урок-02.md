# Урок 2. Как Spring Boot работает под капотом

Продолжаем проект assistant на Java 21 и Spring Boot 3.5. Цель урока — научиться объяснять запуск приложения, обнаружение классов, регистрацию определений бинов и выбор автоконфигураций. В конце мы разберём типичную ошибку старта и выполним практику.

## 1. Точка входа

```java
package com.example.assistant;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class AssistantApplication {
    public static void main(String[] args) {
        SpringApplication.run(AssistantApplication.class, args);
    }
}
```

JVM начинает работу с main. Выражение AssistantApplication.class возвращает объект типа Class, описывающий класс, а не создаёт экземпляр AssistantApplication. SpringApplication получает этот класс как источник конфигурации, строит ApplicationContext и запускает его жизненный цикл. args — аргументы командной строки, которые участвуют в настройке Environment.

Проверь рефлексию отдельно.

```java
Class<?> type = AssistantApplication.class;
System.out.println(type.getSimpleName());
System.out.println(type.getPackageName());
```

Class хранит метаданные о типе. Spring использует метаданные аннотаций для конфигурации. При сканировании class-файлов он может читать байткод библиотекой ASM, не создавая каждый класс как объект.

## 2. Состав @SpringBootApplication

Аннотация объединяет @SpringBootConfiguration, @EnableAutoConfiguration и @ComponentScan. Первая помечает конфигурацию приложения. Вторая включает подбор автоконфигураций. Третья находит компоненты рядом с главным классом.

```java
@SpringBootConfiguration
@EnableAutoConfiguration
@ComponentScan
public class AssistantApplication { }
```

Для обычного приложения используй @SpringBootApplication. Разделение полезно, когда нужно отдельно управлять сканированием или понять механизм. Функции составной аннотации сохраняются, но легко забыть параметр или фильтр. Экспериментируй на отдельной ветке и сравни отчёты запуска.

## 3. Component scanning

Если главный класс лежит в com.example.assistant, сканирование по умолчанию охватывает этот пакет и вложенные: service, repository, config. Пакет com.example.external находится за границей.

```java
package com.example.assistant.service;

import org.springframework.stereotype.Service;

@Service
public class AgentService {
    public String execute() {
        return "Agent is working";
    }
}
```

Spring обнаруживает стереотипы @Component, @Service, @Repository, @Controller, @RestController и @Configuration. Специализированная аннотация дополнительно сообщает назначение класса. Сервис обычно содержит прикладную логику, репозиторий — доступ к данным, контроллер — границу HTTP.

Можно задать базовые пакеты.

```java
@SpringBootApplication(scanBasePackages = {
    "com.example.assistant",
    "com.example.external"
})
```

Частая причина «не найден бин» — класс расположен вне области сканирования. Сначала проверь пакеты и компонент. Не расширяй сканирование на весь корень организации без необходимости: так приложение может случайно захватить чужие конфигурации. Практика — главный класс в корневом пакете своего приложения.

## 4. BeanDefinition и Bean

BeanDefinition — описание того, как создать управляемый объект. Оно хранит класс, имя, scope, зависимости, фабричный метод и lifecycle callbacks. Bean — уже созданный экземпляр.

```text
class-файл → чтение метаданных → BeanDefinition → разрешение зависимостей
           → конструктор и настройка → готовый Bean
```

Определение может быть зарегистрировано раньше, чем объект создан. Обычные singleton-бины создаются при запуске, если не включена ленивая инициализация. Определений в приложении обычно больше, чем классов, написанных командой, потому что стартеры добавляют инфраструктурные определения.

## 5. BeanFactory и ApplicationContext

BeanFactory — базовый контейнер, который хранит определения и выдаёт объекты. ApplicationContext добавляет события, сообщения, ресурсы, интеграцию с обработчиками и удобный жизненный цикл приложения.

```java
ApplicationContext context =
    SpringApplication.run(AssistantApplication.class, args);

System.out.println(context.getClass().getName());
System.out.println(context.getBeanDefinitionCount());
System.out.println(context.getBean(AgentService.class));
```

Тип контекста зависит от приложения и зависимостей. Не привязывай код к конкретному имени реализации. В обычной бизнес-логике внедряй интерфейсы и зависимости через конструктор. getBean полезен в диагностике и инфраструктурном коде. Частое получение бинов вручную скрывает граф зависимостей.

## 6. @Bean и @Configuration

Свой класс можно пометить @Service, но исходный код сторонней библиотеки ты не меняешь. Для неё опиши создание в конфигурации.

```java
@Configuration(proxyBeanMethods = false)
class HttpClientConfig {
    @Bean
    HttpClient httpClient() {
        return HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(5))
            .build();
    }
}
```

Метод @Bean регистрирует возвращённое значение как бин. Имя по умолчанию совпадает с именем метода. Зависимость удобно принимать параметром другого метода @Bean.

```java
@Bean
AssistantService assistantService(NotificationService notifications) {
    return new AssistantService(notifications);
}
```

Spring строит граф по типам и создаёт зависимости раньше потребителей. Порядок методов в файле не задаёт порядок создания. Если есть два бина одного типа, используй @Qualifier или осознанно назначь @Primary.

@Component подходит для собственного класса, который Spring может создать через конструктор. @Bean подходит для внешнего класса, фабрики и сложной настройки. Оба способа создают полноценный управляемый бин.

## 7. Что означает proxyBeanMethods

При стандартном proxyBeanMethods=true Spring создаёт подкласс конфигурации и перехватывает прямые вызовы методов @Bean. Поэтому вызов agentMemory() из метода assistant() возвращает singleton из контейнера.

```java
@Configuration
class AgentConfig {
    @Bean AgentMemory agentMemory() {
        return new AgentMemory();
    }
    @Bean Assistant assistant() {
        return new Assistant(agentMemory());
    }
}
```

Если отключить прокси, обычный вызов Java метода создаст новый объект. Надёжный и явный вариант — принять зависимость параметром.

```java
@Configuration(proxyBeanMethods = false)
class AgentConfig {
    @Bean AgentMemory agentMemory() { return new AgentMemory(); }
    @Bean Assistant assistant(AgentMemory memory) {
        return new Assistant(memory);
    }
}
```

Проверь идентичность ссылок через context.getBean(AgentMemory.class) == context.getBean(Assistant.class).getMemory(). Для singleton ожидается true в обоих вариантах, если зависимости переданы параметрами. Прямой вызов метода при выключенном proxy может создать отдельный экземпляр. Параметры делают связь очевидной и позволяют отключить прокси.

## 8. Starter и автоконфигурация

Starter — удобная зависимость, собирающая совместимый набор библиотек. spring-boot-starter-web подключает веб-стек и серверные компоненты. Autoconfiguration анализирует classpath, зарегистрированные бины, свойства и тип приложения, затем предлагает конфигурацию по умолчанию.

```text
starter → зависимости в classpath → условия конфигурации → бины по умолчанию
```

Это разные роли: стартер приносит библиотеки, автоконфигурация связывает их. Если приложение содержит пользовательский бин, условие @ConditionalOnMissingBean обычно позволяет ему заменить стандартный.

## 9. Условия регистрации

@ConditionalOnClass проверяет класс. @ConditionalOnBean требует существующий бин. @ConditionalOnMissingBean создаёт запасную реализацию. @ConditionalOnProperty проверяет настройку.

```java
@Configuration(proxyBeanMethods = false)
class MemoryConfig {
    @Bean
    @ConditionalOnProperty(
        name = "agent.memory.enabled",
        havingValue = "true"
    )
    AgentMemory agentMemory() {
        return new AgentMemory();
    }
}
```

```properties
agent.memory.enabled=true
```

Проверь три случая: true, false, свойства нет. По умолчанию отсутствующее свойство не совпадает. matchIfMissing=true меняет это поведение. Если обязательный сервис зависит от отключаемого бина, приложение завершится ошибкой создания контекста. Условие нужно согласовать со всем графом зависимостей или предоставить поведение без памяти.

## 10. Собственная автоконфигурация

Библиотека может объявить конфигурационные классы в META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports. Boot читает список кандидатов, проверяет условия и применяет конфигурацию.

```java
@AutoConfiguration
@ConditionalOnClass(HttpClient.class)
public class AgentAutoConfiguration {
    @Bean
    @ConditionalOnMissingBean
    HttpClient agentHttpClient() {
        return HttpClient.newHttpClient();
    }
}
```

Этот класс нужен библиотеке, которую подключают разные приложения. Внутреннему сервису часто достаточно обычной @Configuration. При создании стартеров тестируй сценарии: библиотека отсутствует, пользовательский бин есть, настройка выключена, обязательная зависимость недоступна.

## 11. Последовательность запуска

Упрощённо SpringApplication определяет тип приложения, загружает Environment, создаёт контекст, регистрирует конфигурации и определения, запускает обработчики фабрики, создаёт singleton-объекты, обновляет контекст и запускает runner-ы.

```text
main
 → Environment
 → ApplicationContext
 → BeanDefinition и post-processors
 → singleton beans
 → embedded server
 → ApplicationRunner / CommandLineRunner
 → готовое приложение
```

BeanFactoryPostProcessor работает с определениями до создания большинства прикладных объектов. BeanPostProcessor обрабатывает объекты при создании, например участвует в создании прокси. Ошибка в конструкторе одного обязательного singleton часто останавливает запуск. Именно поэтому ранний сбой конфигурации полезен: система не принимает запросы с неполным графом.

## 12. Диагностика автоконфигурации

Запусти приложение с --debug или временно включи debug=true. В Conditions Evaluation Report видно, какие конфигурации совпали, какие отклонены и почему.

Если не появился клиент модели, проверь: есть ли нужный класс в runtime classpath, задано ли свойство, не исключена ли конфигурация, не зарегистрирован ли конфликтующий бин, совпадает ли версия стартера. Читай первую содержательную причину в отчёте, а не только финальное сообщение «Application failed to start».

## 13. CommandLineRunner

Runner вызывается после подготовки контекста. Он подходит для короткой команды импорта или проверки конфигурации, но долгая работа задерживает готовность приложения.

```java
@Component
class StartupRunner implements CommandLineRunner {
    private final AssistantService service;

    StartupRunner(AssistantService service) {
        this.service = service;
    }

    @Override
    public void run(String... args) {
        service.execute();
    }
}
```

String... — varargs, внутри параметр является массивом строк. Для более сложного импорта поддержи отдельный режим командной строки. Для регулярной фоновой работы используй планировщик или очередь. Не помещай миграцию данных на несколько часов в обычный runner веб-приложения.

## 14. Разбор типичной ошибки

Симптом: AssistantService не создаётся, потому что AgentMemory отсутствует. Проверь условие свойства. Если memory выключена, найди все конструкторы, требующие AgentMemory. Решения: отключать связанный сервис тем же условием, внедрять Optional только если отсутствие является нормальным состоянием, либо предоставить NoOp-реализацию. Не включай память глобально только ради прохождения запуска, пока не выяснил назначение и последствия.

## 15. Практика

1. Создай главный класс в корневом пакете.
2. Добавь AgentService в дочерний пакет и проверь обнаружение.
3. Перемести сервис в com.example.external и объясни ошибку.
4. Верни его и выведи количество и имена BeanDefinition.
5. Зарегистрируй HttpClient через @Bean и внедри конструктором.
6. Проверь proxyBeanMethods и идентичность AgentMemory.
7. Включи условный бин для true, false и отсутствующего свойства.
8. Добавь пользовательский NotificationService и проверь @ConditionalOnMissingBean.
9. Запусти с --debug и найди положительное и отрицательное условие.
10. Добавь CommandLineRunner и проверь момент вызова.

Перед каждым запуском сначала запиши ожидаемый результат. Затем сравни вывод. В отдельном коммите сломай пакет, настройку и обязательную зависимость. Научись распознавать три разные причины отказа старта.

## Вопросы

1. Почему .class не создаёт экземпляр класса?
2. В каком пакете следует разместить главный класс и почему?
3. Чем BeanDefinition отличается от готового Bean?
4. Какую пользу ApplicationContext добавляет поверх BeanFactory?
5. Когда лучше использовать @Bean вместо @Component?
6. Почему параметры методов @Bean делают зависимости яснее?
7. Что изменится при proxyBeanMethods=false и прямом вызове метода конфигурации?
8. Чем starter отличается от autoconfiguration?
9. Что произойдёт, если условный бин отключить, но оставить обязательную зависимость?
10. Где смотреть причину, по которой автоконфигурация не активировалась?
11. Почему длительную работу не следует помещать в CommandLineRunner?

### Источники

- [Spring Boot 3.5 и @SpringBootApplication](https://docs.spring.io/spring-boot/3.5/reference/using/using-the-springbootapplication-annotation.html)
- [Spring Boot 3.5 и автоконфигурация](https://docs.spring.io/spring-boot/3.5/reference/using/auto-configuration.html)
- [Сканирование компонентов Spring Framework](https://docs.spring.io/spring-framework/reference/core/beans/classpath-scanning.html)
- [Java-конфигурация Spring Framework](https://docs.spring.io/spring-framework/reference/core/beans/java/configuration-annotation.html)

