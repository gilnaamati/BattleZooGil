m = argument0
var dig_is_legal = true

if instance_number(obj_planet_structure) > 0
    {
    with m
        {
        var nearest_b = instance_nearest(x,y,obj_planet_structure)
        var distance_to_b = point_distance(x,y,nearest_b.x,nearest_b.y)
        var legal_distance = nearest_b.structure_radius
        
        if distance_to_b <= legal_distance
        {
            dig_is_legal = false
        }
        
        if res_current < current_building_cost
        {
            dig_is_legal = false
        }
        
        
        }
    }
return dig_is_legal;