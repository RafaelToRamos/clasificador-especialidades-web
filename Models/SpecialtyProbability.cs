using System.Text.Json.Serialization;

namespace ClasificadorWeb.Models
{
    public class SpecialtyProbability
    {
        [JsonPropertyName("specialty")]
        public string Specialty { get; set; } = "";

        [JsonPropertyName("probability")]
        public double Probability { get; set; }
    }
}
