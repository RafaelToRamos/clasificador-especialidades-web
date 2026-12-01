using ClasificadorWeb.Models;
using Microsoft.AspNetCore.Mvc;
using System.Diagnostics;
using System.Text;
using System.Text.Json;

namespace ClasificadorWeb.Controllers
{
    public class HomeController : Controller
    {
        private const int MAX_CASE_LENGTH = 6000;

        private readonly IConfiguration _configuration;
        private readonly IHttpClientFactory _httpClientFactory;
        private readonly ILogger<HomeController> _logger;

        public HomeController(IConfiguration configuration, IHttpClientFactory httpClientFactory, ILogger<HomeController> logger)
        {
            _configuration = configuration;
            _httpClientFactory = httpClientFactory;
            _logger = logger;
        }

        public IActionResult Index()
        {
            return View();
        }

        [HttpPost, ValidateAntiForgeryToken]
        public async Task<IActionResult> ClassifyCase(IFormCollection fc)
        {
            // 1) Leer el payload
            string clinicalCase = fc["clinicalCase"].ToString().Trim();

            // 2) Validar requeridos y formato
            if (string.IsNullOrWhiteSpace(clinicalCase))
                return Ok(new { icon = "error", title = "Error", text = "Escribe un caso clínico." });

            if (clinicalCase.Length > MAX_CASE_LENGTH)
                return Ok(new { icon = "error", title = "Error", text = $"El caso no puede pasar de {MAX_CASE_LENGTH} caracteres." });

            // 3) Llamar al servicio externo (Space de Hugging Face)
            try
            {
                List<SpecialtyProbability> probabilities = await CallSpaceAsync(clinicalCase);

                if (probabilities.Count == 0)
                    return Ok(new { icon = "error", title = "Error", text = "El modelo no regresó resultados." });

                return Ok(new
                {
                    specialty = probabilities[0].Specialty,
                    probability = probabilities[0].Probability,
                    probabilities
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Fallo al consultar el Space de Hugging Face");
                return Ok(new
                {
                    icon = "error",
                    title = "Error",
                    text = "No se pudo comunicar con el modelo. Si es la primera consulta, el servidor puede estar despertando: intenta de nuevo en un minuto."
                });
            }
        }

        [ResponseCache(Duration = 0, Location = ResponseCacheLocation.None, NoStore = true)]
        public IActionResult Error()
        {
            return View(new ErrorViewModel { RequestId = Activity.Current?.Id ?? HttpContext.TraceIdentifier });
        }

        private async Task<List<SpecialtyProbability>> CallSpaceAsync(string clinicalCase)
        {
            string spaceUrl = _configuration["HuggingFace:SpaceUrl"]!.TrimEnd('/');
            string apiName = _configuration["HuggingFace:ApiName"]!;
            string callUrl = $"{spaceUrl}/gradio_api/call/{apiName}";

            HttpClient client = _httpClientFactory.CreateClient("HuggingFace");

            // Paso 1: enviar el texto y obtener el id del evento
            string payload = JsonSerializer.Serialize(new { data = new[] { clinicalCase } });
            using HttpResponseMessage postResponse = await client.PostAsync(
                callUrl, new StringContent(payload, Encoding.UTF8, "application/json"));
            postResponse.EnsureSuccessStatusCode();

            using JsonDocument postJson = JsonDocument.Parse(await postResponse.Content.ReadAsStringAsync());
            string eventId = postJson.RootElement.GetProperty("event_id").GetString()!;

            // Paso 2: leer el resultado (Server-Sent Events)
            using HttpResponseMessage getResponse = await client.GetAsync($"{callUrl}/{eventId}");
            getResponse.EnsureSuccessStatusCode();
            string sse = await getResponse.Content.ReadAsStringAsync();

            string? resultData = ExtractCompleteData(sse);
            if (resultData == null)
                throw new InvalidOperationException($"El Space no regresó un evento 'complete'. Respuesta: {sse}");

            using JsonDocument resultJson = JsonDocument.Parse(resultData);
            JsonElement labelOutput = resultJson.RootElement[1];

            var probabilities = new List<SpecialtyProbability>();
            if (labelOutput.ValueKind == JsonValueKind.Object && labelOutput.TryGetProperty("confidences", out JsonElement confidences))
            {
                foreach (JsonElement item in confidences.EnumerateArray())
                {
                    probabilities.Add(new SpecialtyProbability
                    {
                        Specialty = item.GetProperty("label").GetString() ?? "",
                        Probability = item.GetProperty("confidence").GetDouble()
                    });
                }
            }

            return probabilities.OrderByDescending(p => p.Probability).ToList();
        }

        private static string? ExtractCompleteData(string sse)
        {
            string[] lines = sse.Replace("\r", "").Split('\n');
            for (int i = 0; i < lines.Length; i++)
            {
                if (lines[i].Trim() == "event: complete" && i + 1 < lines.Length && lines[i + 1].StartsWith("data:"))
                    return lines[i + 1].Substring("data:".Length).Trim();
            }
            return null;
        }
    }
}
