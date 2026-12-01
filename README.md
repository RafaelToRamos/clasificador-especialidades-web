# Clasificador de Especialidades Médicas con Transformers

**Proyecto Final** · Rafael Tovar Ramos · 177143

Página web: [clasificador-especialidades-web.onrender.com](https://clasificador-especialidades-web.onrender.com)

## 1. Objetivo

Construir tu primer modelo de Procesamiento de Lenguaje Natural (PLN) basado en **Transformers (BERT)** capaz de leer un caso clínico en español y predecir a qué **especialidad médica** debe canalizarse el paciente.

## 2. ¿Con qué datos vamos a trabajar?

Utilizaremos el corpus español **CodiEsp** (*Clinical Case Coding in Spanish*), que contiene 1,000 casos clínicos reales ya divididos en tres carpetas: entrenamiento (train), validación (dev) y prueba (test).

Cada caso cuenta con:

- Un archivo de texto (.txt) con la historia clínica del paciente.
- Una fila en el archivo de diagnósticos (CodiEsp-D.tsv) con sus códigos médicos **CIE-10**.

## 3. Guía paso a paso

### Paso 1: Preparación de los datos (Mapeo de etiquetas)

En medicina existen miles de códigos CIE-10. Para simplificar el problema, agruparemos los casos en **6 especialidades médicas** usando la **primera letra** del primer código diagnóstico de cada paciente (trabajaremos como **clasificación multiclase**, es decir, 1 especialidad principal por caso):

| Primera letra del código CIE-10 | Especialidad médica asignada |
| --- | --- |
| **I** (Sistema circulatorio) | **Cardiología** |
| **M** (Sistema musculoesquelético) | **Ortopedia y Traumatología** |
| **J** (Sistema respiratorio) | **Neumología** |
| **K** (Sistema digestivo) | **Gastroenterología** |
| **G** (Sistema nervioso) | **Neurología** |
| **A, B, E** (Infecciones y metabolismo) | **Medicina Interna** |

*(Nota: Descarta los casos cuyo código principal empiece con otra letra para mantener tus 6 clases limpias).*

#### Paso 1

Se utilizó la lista de 16 categorías diferentes con los códigos para clasificar, ya más adelante haciendo pruebas hay casos en los que falla por que con tan pocos casos en categorías como Otorrinolaringología y ginecología es normal que falle por la cantidad de casos para entrenar, para dejar al 100 hay que agregar más casos al entrenamiento o refinar esas partes sin que en lugar de reconocer patrones solo los como memorice que no es lo que estamos buscando

Para cada caso tomamos el primer código diagnóstico del archivo .tsv, respetando el orden en que viene. Si ese código era R (síntomas) o Z (factores de salud) lo saltamos y usamos el siguiente, porque esos dos capítulos aparecen en casi todas las especialidades y solo meten ruido.

primero los pasamos a mayúsculas

Con estas reglas quedaron 995 de los 1,000 casos

| Partición | Casos originales | Sin código válido | Quedan |
| --- | --- | --- | --- |
| train | 500 | 2 | 498 |
| dev | 250 | 2 | 248 |
| test | 250 | 1 | 249 |
| **Total** | **1,000** | **5** | **995** |

![Casos por especialidad tras filtrar](docs/grafica_casos_por_especialidad.png)

***Clases desbalanceadas***

### Paso 2: Tokenización

Un modelo Transformer no lee palabras directamente, sino fragmentos numéricos llamados *tokens*.

1. Utiliza la librería transformers de **Hugging Face**.
2. Descarga el tokenizador y el modelo preentrenado en español biomédico **BSC-LT/roberta-base-biomedical-clinical-es** (o si prefieres uno general, **dccuchile/bert-base-spanish-wwm-cased**).
3. Configura el tokenizador con truncation=True, padding=True y max_length=512 para ajustar los textos largos al tamaño que soporta el modelo.

### Paso 3: Entrenamiento (*Fine-Tuning*)

1. Utiliza la clase AutoModelForSequenceClassification configurada con num_labels=6.
2. Entrena el modelo usando únicamente la partición **train** y monitorea su avance en cada época con la partición **dev**.
3. Recomendación: Usa un *learning rate* pequeño (ej. 2e-5 o 3e-5), un *batch size* de 8 o 16, y entrena entre **3 y 5 épocas** (puedes usar Google Colab gratuito con GPU activada).

#### Paso 3

Se usó num_labels=16 en lugar de 6 por las 16 clases.

Se intentó con 10 épocas y pesos por clase pero se dejaron 5 por qué no mejoraron los resultado para las especialidades con pocos casos o que están desbalanceadas

### Paso 4: Evaluación y pruebas en vivo

1. Evalúa tu modelo entrenado utilizando la carpeta **test** (datos que el modelo nunca vio durante el entrenamiento).
2. Calcula la exactitud (**Accuracy**), el **F1-Score** y dibuja una **Matriz de Confusión** para observar qué especialidades acierta mejor y cuáles confunde.
3. **Prueba final:** Redacta 3 casos clínicos cortos inventados por ti (por ejemplo, un paciente con dolor en el pecho o una fractura) y comprueba si tu modelo los envía al especialista correcto.

#### Paso 4

Se evaluó con test, 249 casos que el modelo no vio en el entrenamiento.

| Métrica (test) | Valor |
| --- | --- |
| Accuracy | 0.410 |
| F1 macro | 0.313 |
| F1 weighted | 0.378 |

| Especialidad | F1 | Casos en test |
| --- | --- | --- |
| Oftalmología | 0.70 | 24 |
| Nefrología y Urología | 0.56 | 31 |
| Neumología | 0.50 | 5 |
| Dermatología | 0.48 | 12 |
| Oncología | 0.43 | 32 |
| Gastroenterología | 0.34 | 24 |
| Infectología | 0.32 | 23 |
| Cardiología y Angiología | 0.32 | 24 |
| Reumatología y Traumatología | 0.31 | 15 |
| Psiquiatría y Salud Mental | 0.29 | 11 |
| Urgencias y Traumatología Aguda | 0.26 | 20 |
| Neurología | 0.18 | 8 |
| Hematología e Inmunología | 0.00 | 7 |
| Endocrinología y Nutrición | 0.00 | 12 |
| Ginecología y Obstetricia | 0.00 | 1 |
| Otorrinolaringología | sin casos | 0 |

La matriz generada con colab nos dice gráficamente cuales tuvieron mejores aciertos y cuales representan más errores

![Matriz de confusión – test](docs/matriz_confusion.png)

Paciente con dolor en la rodilla después de un choque, no presenta fracturas pero sí dolor constante

Hombre con dolor en garganta y oídos, escurrimiento nasal y dolor de cabeza fuerte,

Mujer con constante pérdida de conocimiento, dificultad para concentrarse y mareos constantes llega a consulta general

- Caso 1 (rodilla): esperada Reumatología y Traumatología → sugerida **Reumatología y Traumatología, 21.5 %**, correcto.
- Caso 2 (garganta/oídos): esperada Otorrinolaringología → sugerida **Urgencias y Traumatología Aguda, 8.5 %**, incorrecto.
- Caso 3 (pérdida de conocimiento): esperada Neurología → sugerida **Cardiología y Angiología, 10.3 %**, incorrecto.

## 4. ¿Qué debes entregar?

1. **Notebook de Python / Google Colab** comentado paso a paso y ejecutado sin errores.
2. **Documento breve (2 a 3 páginas)** que incluya:
    1. Una gráfica con la cantidad de casos que quedaron en cada especialidad tras filtrar los datos.
    2. Tus métricas de evaluación y la matriz de confusión explicada con tus propias palabras.
    3. El resultado de los 3 casos clínicos inventados por ti.

## Versión web

El modelo entrenado se subió a Hugging Face y se usa desde una página web hecha en C# (ASP.NET Core) y publicada en Render. La página manda el caso a la API del modelo y muestra la especialidad sugerida con la probabilidad de las 16.

**Cómo funciona**

Navegador → Servidor C# (Render) → API del Space (Hugging Face) → Modelo

1. El usuario escribe el caso en la página y da clic en "Sugerir especialidad".
2. La página manda el texto al servidor en C#.
3. El servidor llama a la API del Space en dos pasos: primero manda el texto y luego recoge el resultado.
4. El Space carga el modelo desde Hugging Face, tokeniza el texto y saca las probabilidades con softmax.
5. La respuesta regresa al servidor y la página muestra la especialidad y una barra por cada una de las 16.

| Parte | Tecnología |
| --- | --- |
| Página | HTML, CSS y JavaScript (jQuery, Bootstrap, SweetAlert2) |
| Servidor | C# con ASP.NET Core MVC (.NET 8), en Docker sobre Render |
| API del modelo | Python con Gradio en un Space de Hugging Face |
| Modelo | RoBERTa biomédico afinado con transformers y PyTorch |

**Links**

- Página web: [clasificador-especialidades-web.onrender.com](https://clasificador-especialidades-web.onrender.com)
- Modelo en Hugging Face: [huggingface.co/rafaelTovvv/iaProyecto](https://huggingface.co/rafaelTovvv/iaProyecto)
- API del modelo (Space): [huggingface.co/spaces/rafaelTovvv/clasificador-especialidades](https://huggingface.co/spaces/rafaelTovvv/clasificador-especialidades)
- Código de la página: [github.com/RafaelToRamos/clasificador-especialidades-web](https://github.com/RafaelToRamos/clasificador-especialidades-web)

## Bitácora de Uso de IA

Se usó Claude (Claude Code) como apoyo para programar y apoyo en como conectar las diferentes herramientas como render, github y la api de hugging face pro, armar el notebook, corregir errores de versiones.

| Qué pasó | Cómo se corrigió |
| --- | --- |
| La IA usó warmup_ratio en TrainingArguments y al correrlo salió TypeError porque ese parámetro ya no existe en transformers 5. | Se calcularon los pasos totales y se usó warmup_steps con el 10 % de esos pasos. |
| En Colab, la celda con pip install -U a mitad del notebook cambió pyarrow cuando pandas ya estaba cargado y salió ValueError: pyarrow.lib.Array size changed. | Se movió la instalación a la primera celda, antes de cualquier import, y se quitó el -U. |
| La IA configuró el Space con Gradio 4.44.1 y al probarlo salió ImportError: cannot import name 'HfFolder'. | Se cambió a Gradio 6.31.0 y se volvió a probar la API. |
