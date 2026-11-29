s_g = argument0;
b_g = argument1;
b_t = argument2;

var b_q = ds_queue_create()
//var b_g = global.build_1
//var s_g = spots_g;

for (var i = 1; i < ds_grid_height(b_g); i += 1)
{

var b = ds_grid_get(b_g,0,i);
var n = ds_grid_get(b_g,1,i);

repeat (n)
    {
    ds_queue_enqueue(b_q,b);
    }

}


for (var i = 0; i< ds_grid_height(s_g); i += 1)
//for (var i = 0; i < build_amount; i += 1)
{
     
    var spot_a = ds_grid_get(s_g,1,i);
    var spot_x = ds_grid_get(s_g,2,i);
    var spot_y = ds_grid_get(s_g,3,i);
    var spot_p = ds_grid_get(s_g,4,i);
    var spot_t = ds_grid_get(s_g,5,i);
    
    if spot_t = b_t
    {
        if ds_queue_size(b_q) > 0
        {
              b = ds_queue_dequeue(b_q);
              if b != "none"
              {
                build_instant_structure(spot_a,spot_x,spot_y,spot_p,spot_t,b);
              }
        }
          
    }
    else
    {
                
    }
    
}